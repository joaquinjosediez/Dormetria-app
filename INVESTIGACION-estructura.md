# Estructura de investigación en Dormetria

Diciembre 2026. **[Seguro]** está verificado contra fuente; **[Probable]** es
inferencia fuerte; **[Suposición]** es que estoy completando lo que falta.

El pedido fue: *perfiles específicos con código por protocolo que vincula
investigadores con sujetos de forma general.*

Este documento es para decidir, no para ejecutar. No escribí código ni SQL
todavía a propósito: tres de las decisiones de abajo cambian el esquema
entero, y una de ellas no es técnica.

---

## Antes del esquema: lo que esto NO puede ser

Vale empezar por acá porque es lo que hace que un diseño de investigación
sea defendible o no, y es más fácil de corregir ahora que después.

**Un investigador no es un profesional con otro nombre.** El profesional ve
la ficha de *su* paciente porque hay una relación asistencial y el paciente
le dio un código. El investigador ve datos de *muchos* sujetos que no son
sus pacientes y a los que nunca va a atender. Si lo modelamos como "un
profesional con más pacientes", heredamos todos los permisos de la relación
clínica —nombre, correo, teléfono, notas de consulta— para alguien que no
tiene por qué verlos.

**Lo que un investigador necesita casi nunca tiene nombre.** Necesita la
serie de noches, los puntajes, la edad y el sexo. No necesita saber quién
es. Eso no es una concesión: es el diseño correcto, y además es lo que pide
la Ley 25.326 (art. 11 inc. 3: la cesión para investigación puede hacerse
sin consentimiento **si los datos están disociados**).

**Y el consentimiento del tratamiento no alcanza.** Alguien que aceptó usar
la app para dormir mejor no aceptó estar en un estudio. Son dos
consentimientos distintos, con dos momentos distintos, y el segundo tiene
que poder retirarse sin perder el primero.

> Ya existe `research_cohort` en `DEMO-pacientes-y-codigos.md`: una vista que
> hashea el correo con sal (`sha256(email + 'dormetria-research-v1')`) y
> devuelve sexo, edad y métricas. Esa vista es el germen correcto de todo
> esto y conviene construir sobre ella en vez de al lado.

---

## Las tres decisiones

### 1 · ¿El sujeto se entera de que está en un protocolo?

**Abierto (recomendado).** El sujeto ve "Participás en: *Validación de la
EEDSI*", con el nombre del estudio y un botón para salir. Cuesta más de
construir y es lo único compatible con un comité de ética: el
consentimiento informado no es informado si la persona no sabe en qué está.

**Ciego.** El investigador agrega sujetos y el sujeto no lo sabe. Más
simple, y lo descarto: con datos de salud identificables no pasa un comité
y, si alguna vez publicás, el revisor lo va a preguntar.

### 2 · ¿Cómo entra un sujeto a un protocolo?

**Por código, como la vinculación con el profesional (recomendado).** El
estudio tiene un código —`SLEEP-2027-A`— y la persona lo ingresa. El acto de
tipearlo ES el consentimiento, igual que hoy con el código de seis
caracteres. Ventaja: es el mismo gesto que ya conocen y ya está construido.

> **Cuidado, y es la razón por la que esto no se puede copiar tal cual:** hoy
> la validación del código de vinculación vive **sólo en el cliente**. Está
> anotado en `BUGS.md` como `dp_medico_vincula` — un profesional puede
> fabricar el vínculo por API. Si el ingreso a un protocolo hereda ese
> agujero, un investigador podría sumar sujetos sin que consientan. **Esto
> hay que arreglarlo antes, no después**: la validación del código tiene que
> bajar a la base, con una función `security definer`.

**Por invitación del profesional.** Vos proponés el estudio a tu paciente y
él acepta. Más natural en la consulta, pero mezcla los dos roles: el
paciente puede sentir que negarse afecta su atención. Si se hace, el texto
tiene que decir explícitamente que no la afecta.

### 3 · ¿Qué ve el investigador?

Esta es la que más conviene decidir ahora, porque define el esquema.

| | **Disociado** | **Seudonimizado** | **Identificado** |
|---|---|---|---|
| Ve | sexo, edad, métricas | lo mismo + un ID estable | nombre y correo |
| Puede seguir al sujeto en el tiempo | no | sí | sí |
| Puede contactarlo | no | no | sí |
| Ley 25.326 | cesión sin consentimiento (art. 11.3) | requiere consentimiento | requiere consentimiento expreso |
| Comité de ética | trámite simple | el habitual | justificación fuerte |

**Recomendado: seudonimizado.** El ID estable es lo que permite un diseño
longitudinal —medir antes y después—, que es casi todo lo que vas a querer
hacer. Y sin nombre ni correo, el investigador no puede contactar al sujeto
ni reidentificarlo.

Para los estudios que sí necesiten contacto —una entrevista, una
polisomnografía— el camino no es darle los datos al investigador: es que
**la app le mande el pedido al sujeto** y que el sujeto decida. El contacto
lo hace Dormetria, no el investigador.

---

## El esquema, en borrador

Cuatro tablas. Ninguna toca las que ya existen, que es a propósito: un
cambio en `patients` o en `sleep_diary` arriesga el piloto clínico que está
andando.

```
protocolos
  id · codigo ('SLEEP-2027-A') · titulo · descripcion
  investigador_principal · institucion
  comite_etica_ref · fecha_aprobacion
  estado (borrador | reclutando | cerrado)
  variables[]          ← qué tablas/columnas expone, explícito
  consentimiento_txt   ← el texto exacto que firmó el sujeto

investigadores
  email · nombre · institucion
  verificado_por · verificado_el

protocolo_investigadores
  protocolo_id · investigador_email · rol (pi | colaborador | lectura)

protocolo_sujetos
  protocolo_id · subject_id (hash)  ← NUNCA el correo
  consentido_el · consentimiento_version
  retirado_el                       ← se retira, no se borra
```

Cuatro cosas de este borrador que no son adorno:

**`variables[]` explícito.** El protocolo declara qué expone. Sin eso, "dar
acceso al protocolo" significa "dar acceso a todo", y el día que se agregue
una columna nueva los estudios viejos la heredan sin que nadie lo decida.

**`consentimiento_txt` guardado, no referenciado.** Hay que poder reconstruir
qué firmó cada persona el día que lo firmó. Si el texto vive sólo en la
versión actual de la app, eso se pierde con el próximo cambio de redacción.

**`retirado_el` en vez de borrar la fila.** Retirarse de un estudio no borra
lo ya recolectado —eso corrompería un análisis ya hecho—, corta la
recolección hacia adelante. Y el registro de que se retiró es parte de la
auditoría.

**`subject_id` es el hash, nunca el correo.** Reusando el de
`research_cohort`, para que un sujeto tenga el mismo ID en todos los
estudios y en la vista que ya existe.

---

## Lo que hay que resolver antes de escribir una línea

Por orden de bloqueo:

1. **El agujero de `dp_medico_vincula`.** Mientras un vínculo se pueda
   fabricar por API, cualquier permiso que cuelgue de una tabla de relación
   hereda el problema. Esto ya está en `BUGS.md` y ahora además bloquea esto.
2. **Quién aprueba un protocolo.** Hoy no hay comité. ¿Alcanza con la
   afiliación a Universidad Austral? Lo pregunto porque `CLAUDE.md` dice que
   Dormetria **no** debe figurar en el protocolo de ética: si la app es la
   fuente de datos, en algún momento va a tener que figurar en alguno.
3. **Qué pasa con los 112 que ya están.** Sus datos existen y no consintieron
   investigación. Mi lectura: no entran retroactivamente. Si querés
   incluirlos, se les pide el consentimiento nuevo, de a uno.
4. **Jurisdicción.** La exposición está mapeada en Chile, Uruguay, España y
   México. Un sujeto español en un estudio argentino mete al RGPD en la
   conversación, que es bastante más exigente que la 25.326.

---

## Lo que yo haría primero

No las cuatro tablas. Un recorte que se puede probar en semanas:

**Un solo protocolo, el de la EEDSI**, que ya tiene su ruta de validación
escrita en `EEDSI-ruta-de-validacion.md`. Un investigador —vos—, código
único, sujetos que entran por código, y el investigador ve exactamente la
vista `research_cohort` filtrada por los que consintieron. Sin panel de
investigador: una consulta SQL y un CSV.

Eso contesta las preguntas caras —si la gente consiente, si el código
funciona, si los datos sirven— sin construir un sistema de protocolos
múltiples que después haya que rehacer.

---

## Lo que no sé

- Si Universidad Austral tiene un comité que pueda evaluar un estudio con
  datos de una app, o si hay que ir a otro.
- Si la vista `research_cohort` se llegó a crear en la base. Está escrita en
  `DEMO-pacientes-y-codigos.md`, y después de lo de `pac_medico_crea` no voy
  a inferir el estado de la base desde el repositorio.
- Cuántos de los 112 aceptarían. Es la variable que decide si esto sirve, y
  no hay forma de saberla sin preguntar.
