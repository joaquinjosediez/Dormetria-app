# Control de fatiga para empresas — cómo diseñarlo

Transporte de media distancia, operación mayormente nocturna.

---

## 1. "El núcleo sería el test de alerta"

No. El PVT es la **puerta**, no el núcleo — y si lo ponés en el centro,
construís una versión peor de lo que Somni ya tiene andando hace dos años
en minería chilena.

### Por qué el PVT no alcanza como núcleo

**[Seguro] Mide el estado de ahora, no la causa.** Un conductor que
durmió 4 horas anoche y otro con apnea sin diagnosticar que durmió 8
pueden dar el mismo PVT. Al primero le cambiás el turno de hoy y el
martes está bien. El segundo va a volver a fallar **todas las semanas
hasta que alguien le trate la apnea**. Un sistema que solo mide el estado
los trata igual, y por lo tanto no resuelve ninguno de los dos.

**[Seguro] El PVT de 3 minutos no concuerda bien con el de 10.** Un
estudio de 2022 (Frontiers in Neuroscience) encontró validez convergente
inadecuada: **48 de 50 correlaciones de lapsos quedaron por debajo de
0,70**. Es sensible a la privación de sueño y al alcohol —eso está
replicado— pero su fuerte es detectar **cambio dentro de la misma
persona**, no clasificar a alguien contra un corte absoluto.

**[Seguro] En apnea leve puede no tener sensibilidad suficiente.** O sea:
le erra justo en la población que más te interesa pescar.

**[Probable] Es manipulable en las dos direcciones.** Hacia abajo, el que
quiere zafar del turno; hacia arriba, el efecto de práctica de alguien
que lo hace 200 veces al año. Ninguna de las dos se detecta sin la serie
histórica de esa persona.

### Dónde sí es irreemplazable

Contra **la línea de base de esa misma persona**. "Hoy está 180 ms más
lento que su propio promedio de los últimos 30 controles" es una
afirmación sólida. "Hoy dio 350 ms, el corte es 330" no lo es.

Y la línea de base necesita **historia**, que es precisamente lo que
Dormetria ya tiene y un control pre-turno suelto no puede tener.

### El núcleo, entonces

**Tres capas, y la del medio es la que hoy nadie te está vendiendo:**

| Capa | Qué contesta | Quién la tiene |
|---|---|---|
| **Estado** · PVT + KSS pre-turno | ¿Puede manejar esta noche? | Somni y varios |
| **Deuda** · diario, actograma, SRI, horas entre turnos | ¿Por qué llega así? ¿Es el turno o es él? | Dormetria |
| **Causa** · escalas, STOP-BANG, dTCC-I, derivación | ¿Qué hacemos para que deje de pasar? | Dormetria, y casi nadie más |

**La frase de venta no es "detectamos fatiga".** Esa ya está tomada. Es:
*"detectamos la fatiga y además tratamos la causa, así el mismo conductor
deja de fallar"*. Un conductor con apnea tratada es un costo que
desaparece; un conductor con apnea detectada todas las semanas es un
costo recurrente y un juicio esperando.

---

## 2. El riesgo que hunde el proyecto, y no es técnico

**[Seguro] Si reportar que durmió mal le cuesta el viaje, miente.**

Eso no es una opinión sobre la gente: es el hallazgo central de la
literatura de FRMS. El miedo a la sanción y la falta de un canal claro
son las causas documentadas de subreporte, y el efecto es que los
indicadores se ven **mejor** de lo que la operación está. Somni lo pone
explícito en su propia página: *"Uso no punitivo: los resultados sirven
para prevenir y nunca para sancionar al trabajador."*

Vos ya hiciste este razonamiento dos veces en Dormetria. Cuando sacaste
la racha del diario escribiste el motivo en el código: *"crea un
incentivo para completar hacia atrás una noche que no se recuerda. O
sea, para inventar datos."* Es exactamente la misma estructura.

### La pregunta que hay que contestar ANTES de escribir una línea de código

**¿Quién paga el turno que el conductor pierde cuando el test dice que
no?**

- Si lo paga el conductor → el sistema está muerto antes de arrancar. Va
  a aprender en dos semanas qué botón apretar para pasar.
- Si lo paga la empresa → tenés un sistema que puede funcionar, y la
  empresa va a querer que los rojos sean pocos, que es el incentivo
  correcto.

Esto va **en el contrato, no en la app**. Y conviene que esté escrito
antes de la primera demo, porque es lo primero que va a preguntar el
delegado gremial.

### Y el corolario incómodo

Si la empresa no acepta eso, el piloto igual se puede hacer — pero
**ciego**: el semáforo no bloquea a nadie, solo se registra, y a los seis
meses se compara la tasa de incidentes contra el riesgo predicho. Es más
lento y vale menos comercialmente, pero no te quema la confianza de los
conductores, que es el activo que no se recupera.

---

## 3. Protección de datos: el diseño legal manda sobre el técnico

### El problema

[Seguro] La Ley 25.326 clasifica los datos de salud como **sensibles**
(art. 2) y establece que **"ninguna persona puede ser obligada a
proporcionar datos sensibles"** (art. 7). El consentimiento tiene que ser
libre, expreso e informado (art. 5).

[Probable] El consentimiento de un empleado hacia su empleador es
jurídicamente frágil precisamente por la asimetría: cuesta sostener que
es "libre" cuando lo pide quien firma el recibo de sueldo. Es la misma
discusión que ya existe con el fichaje biométrico. **No soy abogado y
esto no es asesoramiento legal** — con la SAS en constitución y un
contrato empresa de por medio, esto lo tiene que ver un abogado
especializado en datos y uno laboral.

### La consecuencia de diseño

**La empresa no puede ser nunca la responsable del tratamiento de los
datos clínicos.** Si lo es, cada diario de sueño de cada conductor es un
dato sensible en poder del empleador, y eso es exposición regulatoria y
laboral de la empresa, no tuya — pero te la van a cobrar a vos cuando
aparezca.

El esquema que se sostiene:

- **Responsable del dato clínico:** el profesional tratante (o Dormetria
  como prestador de salud), con el conductor como titular.
- **La empresa:** recibe un **derivado**, no el dato. Y el derivado no es
  un dato de salud: es una decisión operativa.
- **Dos consentimientos separados**, firmados por separado, revocables
  por separado: uno para el control pre-turno (lo mínimo operativo) y
  otro, **voluntario de verdad**, para el seguimiento clínico. El segundo
  se puede revocar sin perder el trabajo, y eso tiene que estar escrito
  en el mismo papel.

---

## 4. La arquitectura: tres anillos

La regla, en una línea: **la empresa recibe la decisión, nunca la
evidencia.**

### Anillo 1 · Clínico — solo el conductor y su profesional

Diario de sueño, actograma, escalas, diagnósticos, dTCC-I, la serie
completa de PVT. **La empresa no ve nada de esto. Nunca. Ni agregado con
n chico, ni "para un estudio".**

Es lo que Dormetria ya hace hoy, con las mismas políticas RLS.

### Anillo 2 · Aptitud — lo que ve el supervisor de operaciones

Una fila por conductor y por turno:

| Campo | Ejemplo |
|---|---|
| Conductor | Legajo 4412 |
| Turno | 16-dic 22:00 |
| Control hecho | Sí · 21:38 |
| Resultado | **ÁMBAR** |
| Medida sugerida | Relevo en la parada intermedia |
| Estado | Cerrada · 21:52 · supervisor Gómez |

**Lo que NO está en esa fila:** cuántas horas durmió, el valor del PVT,
el KSS, si tiene apnea, si está en tratamiento, si toma algo. El
supervisor **no necesita** ninguna de esas cosas para decidir si lo
releva. Y si no las necesita, no las tiene.

Tres estados y nada más:

- **VERDE** — sin observaciones.
- **ÁMBAR** — medida operativa (relevo, pausa, cambio de tramo, repetir
  el control en 1 h).
- **ROJO** — no conduce este turno. Lo cubre otro.

### Anillo 2b · Clínico-laboral — el servicio médico de la empresa

Acá va el **motivo** del ámbar o el rojo, y solo acá. Es la división
clásica de medicina del trabajo y es la que la ley acompaña: el médico
laboral sabe por qué, el jefe de operaciones sabe qué hacer.

Si la empresa no tiene servicio médico —probable en una flota de media
distancia— ese rol lo ocupa un profesional de tu directorio, contratado
por la empresa pero con secreto profesional frente a ella. **Eso además
es producto tuyo**, no un favor.

### Anillo 3 · Agregado — gerencia

Estadística de flota: cobertura de controles, porcentaje de rojos por
franja horaria, por ruta, por rotación de turno. Nunca nominal.

**Con piso de n.** Si un grupo tiene menos de 5 personas, no se muestra:
"3 conductores en la ruta Rosario, 33 % de rojos" identifica a uno. Ese
piso ya existe en tu panel de admin (`DM_ADM_MIN = 5`) y por el mismo
motivo.

Y es el anillo que más vale comercialmente: es el que le dice a la
empresa **que el problema es el diagrama de turnos**, no los conductores.

---

## 5. Cómo se implementa sobre lo que ya tenés

### Tablas nuevas

```sql
-- La empresa y quién es quién adentro.
create table if not exists public.empresas (
  id          bigserial primary key,
  nombre      text not null,
  creada_en   timestamptz not null default now()
);

create table if not exists public.empresa_miembros (
  id          bigserial primary key,
  empresa_id  bigint not null references public.empresas(id),
  email       text   not null,
  rol         text   not null check (rol in ('conductor','supervisor','medico','gerencia')),
  legajo      text,
  activo      boolean not null default true,
  unique (empresa_id, email)
);

-- El control pre-turno CRUDO. Acá viven el PVT y el KSS.
-- Esta tabla NO la lee ningún supervisor. Nunca.
create table if not exists public.controles_preturno (
  id            bigserial primary key,
  empresa_id    bigint not null references public.empresas(id),
  email         text not null,
  turno_inicio  timestamptz not null,
  hecho_en      timestamptz not null default now(),
  kss           smallint,            -- Karolinska 1-9
  samn_perelli  smallint,            -- 1-7
  pvt_media_ms  numeric,
  pvt_lapsos    smallint,
  pvt_falsos    smallint,
  horas_sueno   numeric,             -- declarado, no del diario clínico
  unique (empresa_id, email, turno_inicio)
);

-- El DERIVADO. Esto es lo único que ve la operación.
create table if not exists public.aptitud_turno (
  id            bigserial primary key,
  empresa_id    bigint not null references public.empresas(id),
  email         text not null,
  turno_inicio  timestamptz not null,
  semaforo      text not null check (semaforo in ('verde','ambar','rojo','sin_control')),
  medida        text,
  cerrada_en    timestamptz,
  cerrada_por   text,
  -- Por qué dio eso. Visible SOLO para el rol 'medico'.
  motivo_clinico text,
  unique (empresa_id, email, turno_inicio)
);
```

### La parte que no es negociable: el derivado se calcula en el servidor

El semáforo lo escribe una función con `security definer` que lee
`controles_preturno` y escribe `aptitud_turno`. **El navegador del
supervisor nunca recibe los valores crudos**, ni siquiera para
descartarlos.

Esto no es paranoia de diseño: en esta app ya pasó que un filtro del
lado del cliente no era una frontera de seguridad, y la auditoría de
Vitale sobre v78 va en la misma dirección. Un `select` que trae todo y
oculta columnas en el HTML **no oculta nada**: está en la pestaña Red del
navegador.

Las policies, en una línea cada una:

- `controles_preturno` → **SELECT solo el propio conductor**. Nadie más.
  Ni supervisor, ni gerencia, ni médico (el médico lee el motivo ya
  derivado, no el crudo).
- `aptitud_turno` → SELECT para supervisores **de su empresa**, con la
  columna `motivo_clinico` excluida por una **vista** (no por el front).
- Una vista `v_aptitud_operacion` sin `motivo_clinico`, y los
  supervisores tienen permiso sobre la vista, **no sobre la tabla**.
- Agregados → vista con `having count(*) >= 5`.

### Lo que ya tenés y se reusa tal cual

- **El PVT.** Ya está construido.
- **El diario, el actograma, el SRI, la ventana de sueño.**
- **El motor de sugerencias de mod306**, que ya deriva por bandera roja
  (ESS ≥16, STOP-BANG ≥5) — que en una flota nocturna es exactamente lo
  que hay que pescar.
- **La dTCC-I**, incluido el tamizaje de seguridad: la pregunta
  *"¿manejás o operás maquinaria como parte de tu trabajo?"* ya está, y
  acá la respuesta es sí para todos.
- **El directorio**, que es a dónde van los rojos clínicos.

Lo que falta construir de cero es poco: las cuatro tablas, la función
que deriva el semáforo, una pantalla de supervisor y una de gerencia.

---

## 6. El piloto

Somni ofrece hasta 30 operadores. Copiá la escala: no sirve hacerlo más
chico y no te conviene hacerlo más grande.

**Diseño sugerido — 8 semanas, 20 a 30 conductores:**

1. **Semanas 1–2 · línea de base, ciego.** Control pre-turno todas las
   noches. **El semáforo no bloquea a nadie** y el supervisor no lo ve.
   Sirve para dos cosas: construir la línea de base individual de cada
   conductor (sin la cual el PVT no dice nada) y medir cuánta gente
   cumple el control sin presión.
2. **Semanas 3–8 · activo.** El semáforo llega al supervisor. Los rojos
   se cubren y **se pagan**.
3. **En paralelo, desde el día 1 · la capa clínica.** Diario de sueño
   voluntario, STOP-BANG y ESS a todos. En una flota nocturna de media
   distancia esperás encontrar apnea sin diagnosticar en una proporción
   que va a sorprender a la empresa. *[Suposición: no tengo la
   prevalencia en esta población argentina; hay que medirla, no
   afirmarla.]*

**Qué se mide al cierre, decidido ANTES de empezar:**

- Cobertura de controles (¿lo hacen?).
- Rojos por franja horaria y por tipo de rotación → el diagrama de turnos.
- Cuántos conductores con bandera clínica, cuántos llegaron a consulta,
  cuántos iniciaron tratamiento.
- Cambio del PVT individual contra su propia base, en los tratados.

Ese último punto es el que ningún competidor puede mostrar.

---

## 7. Qué preguntarle a la empresa antes de firmar

1. ¿Quién paga el turno de un rojo? (Si no hay respuesta, no hay piloto.)
2. ¿Hay delegado gremial? ¿Participó de la conversación? Si se entera
   después, el sistema se cae solo.
3. ¿Tienen servicio médico laboral o ART con médico asignado?
4. ¿Qué pasa hoy cuando un conductor dice que no está para manejar?
   (La respuesta describe la cultura real, no la del manual.)
5. ¿Cuántos incidentes y near-miss nocturnos tuvieron en 24 meses?
   Sin eso no hay contra qué comparar nada.
6. ¿Los conductores tienen celular propio con datos? ¿La empresa los
   paga? (Un control pre-turno que le gasta los datos al conductor no se
   hace.)
7. ¿El diagrama de turnos lo pueden cambiar, o está cerrado por
   convenio? Si no se puede tocar, el anillo 3 no sirve para nada.
8. ¿Aceptan por escrito que el resultado no se usa para sancionar ni
   para decidir desvinculaciones?
9. ¿Quién firma el contrato de tratamiento de datos, y aceptan que la
   empresa **no** sea responsable del dato clínico?
10. ¿Qué pasa cuando un conductor revoca el consentimiento clínico?
    (Respuesta correcta: sigue haciendo el control pre-turno y no pasa
    nada más.)

---

## 8. Lo que no sé y hay que averiguar

- **[Probable] En Argentina no hay una norma de fatiga equivalente al
  D.S. 024-2016-EM peruano**, que es la palanca comercial de Somni en
  Perú. Acá el apoyo normativo es más indirecto: el deber general de
  seguridad del empleador y el descanso de 12 horas entre jornadas de la
  Ley 20.744. Buscando resoluciones de CNRT sobre tiempos de conducción
  para media distancia no encontré un texto vigente consolidado — la
  Resolución 115/2018 cubre relevos a mitad de trayecto en pasajeros.
  **Hay que verificarlo en el Boletín Oficial antes de decirlo en una
  reunión**, porque es el argumento que la empresa va a repreguntar.
- Si la ART tiene algún programa o bonificación por gestión de fatiga.
  Si existe, es el argumento económico más fuerte y no lo estoy usando.
- Prevalencia de apnea en conductores profesionales nocturnos en
  Argentina. Internacionalmente es alta; local no la tengo.

---

## 9. Lo que yo no haría

- **No prometas predicción.** Somni dice "92 % de exactitud validada por
  la PUCV" sobre su modelo. Vos no tenés eso validado y no lo vas a tener
  en seis meses. Prometer predicción sin validación es lo contrario de
  tu brújula, y en un juicio por un accidente esa frase se lee en voz
  alta.
- **No arranques con cámaras en cabina (DMS).** Es caro, es el punto de
  máxima fricción con los conductores y es donde Somni ya está. Primero
  la capa que ellos no tienen.
- **No mezcles la base.** Datos de empresa y datos clínicos de los
  pacientes del piloto actual en el mismo proyecto de Supabase es la
  misma decisión que te dejó staging apuntando a producción. Si esta
  rama avanza, **proyecto separado desde el primer día.**
