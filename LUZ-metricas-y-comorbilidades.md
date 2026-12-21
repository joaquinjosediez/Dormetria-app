# Luz, oscuridad y patología del sueño: qué mide la literatura y qué puede medir Dormetria

Diciembre 2026. Revisión para decidir qué de esto es defendible poner en la app.

---

## Lo primero, porque cambia cómo se lee todo lo demás

**Dormetria no tiene sensor de luz.** Prácticamente toda la evidencia que
sigue se construyó con acelerómetros de muñeca con fotodiodo, midiendo la
luz que efectivamente le llega al ojo de la persona, minuto a minuto,
durante una semana. Eso es un dato que la app no tiene y no va a tener
sin un dispositivo.

Lo que la app sí tiene es el **fotoperiodo astronómico** del lugar y la
fecha: a qué hora hubo luz disponible. No es lo mismo. Una persona puede
pasar diez horas de luz solar adentro de una oficina a 200 lux y otra
puede salir a correr; el fotoperiodo es idéntico y la exposición difiere
en dos órdenes de magnitud.

Esta distinción no es un tecnicismo. Decide qué puede afirmar el informe
y qué no.

---

## 1. Las métricas que usa la literatura

### 1.1 Métricas de exposición a luz (requieren sensor)

**mEDI — melanopic Equivalent Daylight Illuminance** (lux melanópicos,
norma CIE S 026). Es la unidad que pondera el espectro según la
sensibilidad de la melanopsina de las células ganglionares
intrínsecamente fotosensibles, que son las que llevan la señal al núcleo
supraquiasmático. No es el lux fotópico del fotómetro común.

El consenso de Brown y col. (2022, *PLoS Biology*) fijó tres umbrales
para adultos sanos de 18 a 55 años con horario diurno:

| Momento | Recomendación | Medición |
|---|---|---|
| Día | **≥ 250 lux mEDI** | plano vertical, a la altura del ojo |
| Tarde-noche, desde 3 h antes de acostarse | **≤ 10 lux mEDI** | ídem |
| Durante el sueño | **≤ 1 lux mEDI** | ambiente; hasta 10 si hace falta ver para una tarea |

Los autores aclaran que mEDI es *el mejor predictor existente hoy* de las
respuestas de alerta a la luz, derivado de los dos efectos mejor
estudiados —supresión de melatonina y corrimiento de fase—, y que los
umbrales no están validados fuera de ese grupo etario.
[→ PLoS Biology](https://journals.plos.org/plosbiology/article?id=10.1371%2Fjournal.pbio.3001571)

**TAT (time above threshold)** y **MLiT (mean light timing above
threshold)**: cuántos minutos por día se superó un umbral, y a qué hora
media ocurrió. Son las dos que más se usan en los estudios grandes de
cohorte porque se calculan directo del registro del sensor.

### 1.2 Métricas no paramétricas del ritmo descanso-actividad

Estas **no necesitan sensor de luz** —salen de la actigrafía de
movimiento— pero tampoco salen de un diario de sueño. Las incluyo porque
son el vocabulario con el que la literatura habla de "ritmo robusto" y
conviene no usar esas palabras en otro sentido.

- **M10**: actividad media de las 10 horas más activas del día.
- **L5**: actividad media de las 5 horas menos activas.
- **RA (amplitud relativa)** = (M10 − L5) / (M10 + L5). Mide el contraste
  día-noche. Baja = el día y la noche se parecen.
- **IV (variabilidad intradiaria)**: cuán fragmentado está el ritmo
  dentro de un día.
- **IS (estabilidad interdiaria)**: cuán parecidos son los días entre sí.

### 1.3 SRI — Sleep Regularity Index

Probabilidad de estar en el mismo estado (dormido/despierto) a la misma
hora en dos días consecutivos. 0 a 100. **Dormetria ya lo calcula** y es
la única de esta sección que la app tiene de verdad.

---

## 2. Con qué se asoció cada cosa

Todas las cohortes grandes que siguen salen del **UK Biobank**, submuestra
de ~85.000–88.000 personas de 40 a 69 años que usaron sensor de luz una
semana. Es básicamente la misma población analizada para distintos
desenlaces, lo cual es una fortaleza (comparabilidad) y una debilidad
(una sola cohorte, un solo país, latitud alta, todos blancos en su
mayoría).

### Mortalidad

Windred y col., 2024, *PNAS*. n = 88.905, seguimiento ~8 años.

- Decil superior de luz nocturna: **HR 1.21 a 1.34** para mortalidad por
  toda causa.
- Menos luz diurna → más riesgo.
- Luz diurna, luz nocturna y amplitud circadiana predijeron mortalidad
  **cardiometabólica** con HR mayores que para las otras causas.
- Robusto a edad, sexo, etnia, fotoperiodo, sociodemográficas y estilo de
  vida.

Los propios autores señalan una explicación alternativa que importa: la
luz diurna **coocurre con actividad física**. Parte del beneficio
atribuido a la luz puede ser el de salir a caminar.
[→ UK Biobank](https://www.ukbiobank.ac.uk/publications/brighter-nights-and-darker-days-predict-higher-mortality-risk-a-prospective-analysis-of-personal-light-exposure-in-88000-individuals/)
· [→ PDF](https://researchnow-admin.flinders.edu.au/ws/portalfiles/portal/140950038/Windred_Brighter_P2024.pdf)

### Diabetes tipo 2

Windred y col., 2024, *The Lancet Regional Health – Europe*. n ≈ 84.790,
13 millones de horas de sensor, 670.000 persona-años.

- Decil superior de luz nocturna vs. el más oscuro: **HR 1.53
  (IC95% 1.32–1.77)** para diabetes tipo 2 incidente.
- Independiente de la duración del sueño.
- El puntaje de riesgo poligénico y la exposición a luz contribuyeron de
  forma **independiente**: no es que la luz solo afecte a los
  predispuestos.

Es el efecto más grande de toda esta literatura y el más citado.
[→ The Lancet Reg Health Eur](https://www.thelancet.com/journals/lanepe/article/PIIS2666-7762(24)00110-8/fulltext)
· [→ PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11281921/)

### Trastornos psiquiátricos

Burns y col., 2023, *Nature Mental Health*. n ≈ 86.772. **Transversal**,
no prospectivo — importa para la causalidad.

- Más luz diurna → menor riesgo de depresión mayor, TEPT, psicosis y
  autolesión, independiente de la luz nocturna y ajustado por
  sociodemográficas, fotoperiodo, actividad, calidad de sueño y salud
  cardiometabólica.
- Más luz nocturna → mayor probabilidad de depresión mayor **incluso en
  el cuartil más luminoso de día**. También ~20 % más de riesgo de
  psicosis, y mayor probabilidad de trastorno bipolar en los niveles
  altos.
[→ medRxiv (preprint)](https://www.medrxiv.org/content/10.1101/2022.10.16.22280934v1)

### Demencia

Zheng y col., 2026 (Wiley). n = 87.577, mediana 8,1 años, 741 casos.

- Luz diurna media **> 1000 lux**: **HR 0,84 (IC95% 0,71–0,99)**.
- El efecto fue más marcado en quienes tenían mucha luz nocturna,
  cronotipo vespertino, o **APOE ε4**.
- Análisis de mediación (exploratorio): los ritmos descanso-actividad y
  medidas estructurales cerebrales explicarían hasta un tercio de la
  asociación.
[→ Wiley](https://onlinelibrary.wiley.com/doi/10.1002/gps3.70039)

### Cardiovascular, vía el ritmo descanso-actividad

Metaanálisis de 109.365 adultos:

- **RA baja** → más mortalidad cardiovascular y por toda causa.
- **IV alta** → más prevalencia cardiovascular y más mortalidad.
- **IS: sin asociación significativa con ningún desenlace.**

Ese último punto es útil en sentido negativo: de las tres métricas, la
que mide "los días se parecen entre sí" es la que **no** se asoció a
nada. Conviene tenerlo en cuenta antes de construir un puntaje de
regularidad y presentarlo como marcador de riesgo.
[→ PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC13745128)

### Obesidad

Metaanálisis 2025: grupo de mayor exposición a luz nocturna, **OR 1,19
(IC95% 1,13–1,26)** para sobrepeso/obesidad. Otro metaanálisis dio 14 %,
pero con heterogeneidad **I² = 92,5 %**, que es demasiada para promediar
con tranquilidad.
[→ BMC Public Health](https://link.springer.com/article/10.1186/s12889-025-25883-3)

---

## 3. Lo que NO está establecido

Esto es tan importante como lo anterior.

**Causalidad.** Todo lo de arriba es observacional. La dirección puede
ser la inversa en varios casos: una persona deprimida sale menos de la
casa; alguien con demencia incipiente altera sus rutinas antes del
diagnóstico. Los estudios ajustan, no aleatorizan.

**Luz brillante en el trastorno de fase retrasada.** Acá hay un conflicto
que conviene conocer. La guía de la AASM de 2015 para trastornos
intrínsecos del ritmo circadiano **juzgó insuficiente la evidencia** para
recomendar luz brillante, evitación de luz o cronoterapia en adultos con
TSVFR; la única recomendación fue melatonina en horario. La AASM sí
recomienda luz brillante nocturna para el trastorno de fase **adelantada**
—que es lo contrario— y mucha divulgación confunde las dos cosas. El
mecanismo (luz después del mínimo de temperatura corporal adelanta la
fase, antes la retrasa) está bien establecido; lo que no alcanzó el
umbral de evidencia fue el efecto clínico.
[→ AASM CPG](https://aasm.org/resources/clinicalguidelines/crswd-intrinsic.pdf)

**Intervención en demencia.** Un ECA por conglomerados de 24 semanas en
demencia severa (n = 61) **no** mejoró los ritmos descanso-actividad con
luz brillante ambiental. La asociación epidemiológica es sólida; la
intervención, por ahora, no.
[→ Clocks & Sleep](https://doi.org/10.3390/clockssleep3030032)

**Parkinson y cáncer.** No encontré cohortes 2025-2026 que crucen
exposición a luz, ritmo descanso-actividad y esas patologías. Lo único
sobre Parkinson es un registro de ensayo sin resultados publicados.
Tratarlo como no establecido.

**Si las intervenciones domésticas sirven.** Los propios autores del
estudio de diabetes dicen que sigue sin estar claro si anteojos con
filtro o antifaz reducen el riesgo.

---

## 4. Un hallazgo que toca directamente el actograma que acabamos de hacer

Zerbini y col., 2021, *Journal of Pineal Research*:

> El intervalo entre el DLMO y el **amanecer** o el **atardecer** varía
> entre 4 y 6 horas a lo largo del año. El intervalo entre el DLMO y el
> **mediodía solar** se mantiene casi constante.

Si eso se replica, el amanecer y el atardecer **no son el ancla estable**
del reloj interno; el mediodía sí. La consecuencia práctica para nuestro
dibujo es precisa:

- La franja de luz es correcta como **descripción de la luz disponible**
  ese día en ese lugar. Eso es exactamente lo que calcula.
- **No** habilita a leerla como "el sueño debería caer entre el atardecer
  y el amanecer". Esa inferencia no está respaldada.
- Y el **desfase solar del huso** —que ya calculamos y que en Mendoza es
  de +96 min— pasa a ser la métrica *más* interesante de las que tenemos,
  no la curiosidad de astronomía que parecía. Si el ancla es el mediodía
  solar, vivir con el reloj adelantado hora y media respecto del sol es
  una presión de fase permanente.
[→ J Pineal Res](https://onlinelibrary.wiley.com/doi/10.1111/jpi.12723)

---

## 5. Qué puede calcular Dormetria hoy, y qué no puede afirmar

### Puede, con lo que ya tiene

| Métrica | De dónde sale | Estado |
|---|---|---|
| Fotoperiodo exacto (amanecer, atardecer, crepúsculo civil) | NOAA + provincia | **ya está** |
| Desfase del mediodía solar vs. reloj | ídem | **ya está**, sin usar |
| SRI | diario de sueño | **ya está** |
| Ángulo de fase matinal: minutos entre amanecer y hora de levantarse | diario + fotoperiodo | falta, trivial |
| Ángulo de fase vespertino: minutos entre atardecer y hora de acostarse | ídem | falta, trivial |
| Minutos de sueño que caen dentro de la oscuridad vs. dentro de la luz | ídem | falta, fácil |
| Pantallas en las 3 h previas a acostarse | ya se registra | **ya está**, cruzable con el umbral de 10 lux mEDI solo como señal cualitativa |

### No puede, y no debería insinuar que puede

- Cualquier número en lux o en mEDI.
- "Tu exposición a luz diurna fue de X."
- Comparar al paciente contra los umbrales de Brown 2022. Esos umbrales
  son de luz *en el ojo*; el fotoperiodo es luz *disponible en el cielo*.
  Presentarlos juntos sería el error caro: parecería medición y sería
  inferencia.
- Atribuir riesgo de diabetes, demencia o mortalidad a partir del
  fotoperiodo. Esos HR se estimaron con sensores.

---

## 6. Propuesta, ordenada por relación valor/riesgo

**1 · Ángulo de fase matinal y vespertino.** Dos restas. Es la métrica
que el actograma ya está dibujando sin ponerle número, y es defendible
porque describe exactamente lo que mide: cuánto tiempo pasa entre que hay
luz y que la persona se levanta. Sin afirmar nada sobre su reloj interno.

**2 · Sacar el desfase solar del cajón.** Ya está calculado y hoy no se
muestra. Es un dato por provincia, no por paciente, y contextualiza todo
lo demás: en Mendoza, levantarse 07:00 del reloj es levantarse 05:24
solares. Va en el informe como una línea, no como un puntaje.

**3 · Minutos de sueño fuera de la oscuridad.** Útil sobre todo en
trabajadores nocturnos y en verano patagónico, donde el problema es
visible y la persona no lo tiene nombrado.

**4 · No construir un "puntaje de luz".** Es la tentación obvia y es
donde se rompería la regla de que los datos tienen que ser confiables:
sería un número con apariencia de medición, construido sobre una
inferencia astronómica, al lado de literatura que usó sensores. El
fotoperiodo describe la oportunidad de luz, no la exposición.

**5 · Si en algún momento hay sensor** —un reloj, o el sensor de luz
ambiente del teléfono, que es ruidoso pero existe— ahí sí se abre TAT y
MLiT, y recién ahí los umbrales de Brown son comparables.

---

## Fuentes

- Brown TM y col. (2022). Recommendations for daytime, evening, and nighttime indoor light exposure. *PLoS Biology* 20(3):e3001571.
- Windred DP y col. (2024). Brighter nights and darker days predict higher mortality risk. *PNAS* 121(43):e2405924121.
- Windred DP y col. (2024). Personal light exposure patterns and incidence of type 2 diabetes. *Lancet Reg Health Eur*.
- Burns AC y col. (2023). Day and night light exposure are associated with psychiatric disorders. *Nature Mental Health*.
- Zheng y col. (2026). Wearable-device-measured daytime and nighttime light exposures and dementia risk.
- Metaanálisis de ritmo descanso-actividad y enfermedad cardiovascular (109.365 adultos).
- Mao y col. (2025). Artificial light at night and obesity: systematic review and meta-analysis. *BMC Public Health*.
- Auger RR y col. (2015). AASM Clinical Practice Guideline: Intrinsic Circadian Rhythm Sleep-Wake Disorders.
- Zerbini G y col. (2021). Weekly, seasonal, and chronotype-dependent variation of DLMO. *J Pineal Res*.
